import api, { route } from '@forge/api';
import { sanitizeAssetId, sanitizeProjectKey } from './melEngine.js';

const SEARCH_FIELDS = ['summary', 'description', 'status', 'labels', 'created', 'issuetype', 'priority'];

export function extractTextFromAdf(adf) {
  if (!adf) return '';
  if (typeof adf === 'string') return adf;
  const parts = [];
  function walk(node) {
    if (!node) return;
    if (typeof node.text === 'string') parts.push(node.text);
    if (Array.isArray(node.content)) {
      for (const child of node.content) walk(child);
      if (node.type === 'paragraph' || node.type === 'heading' || node.type === 'listItem') {
        parts.push('\n');
      }
    }
  }
  walk(adf);
  return parts.join(' ').replace(/\s+\n/g, '\n').trim();
}

export function buildAdfDocument(sections = []) {
  const content = [];
  for (const section of sections) {
    if (section.heading) {
      content.push({
        type: 'heading',
        attrs: { level: section.level || 3 },
        content: [{ type: 'text', text: String(section.heading) }]
      });
    }
    for (const p of section.paragraphs || []) {
      content.push({
        type: 'paragraph',
        content: [{ type: 'text', text: String(p) }]
      });
    }
    if ((section.bullets || []).length > 0) {
      content.push({
        type: 'bulletList',
        content: section.bullets.map((b) => ({
          type: 'listItem',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: String(b) }] }]
        }))
      });
    }
  }
  return {
    type: 'doc',
    version: 1,
    content: content.length > 0 ? content : [{ type: 'paragraph', content: [{ type: 'text', text: 'DeferralGuard Record' }] }]
  };
}

async function parseJiraError(res, label) {
  let detail = `HTTP ${res.status}`;
  try {
    const body = await res.json();
    const msgs = [
      ...(body.errorMessages || []),
      ...Object.entries(body.errors || {}).map(([k, v]) => `${k}: ${v}`)
    ];
    if (msgs.length > 0) detail = `${detail} — ${msgs.join('; ')}`;
  } catch {
    // ignore unparseable body
  }
  return new Error(`Jira ${label} failed (${detail}). Verify project permissions and required fields.`);
}

function normalizeIssue(raw) {
  const fields = raw?.fields || {};
  return {
    key: raw?.key,
    id: raw?.id,
    projectKey: fields.project?.key || (raw?.key ? String(raw.key).split('-')[0] : null),
    summary: fields.summary || '',
    descriptionText: extractTextFromAdf(fields.description),
    status: fields.status?.name || 'Open',
    statusCategory: fields.status?.statusCategory?.key || 'new',
    labels: fields.labels || [],
    created: fields.created || new Date().toISOString(),
    issueType: fields.issuetype?.name || 'Task',
    priority: fields.priority?.name || 'Medium'
  };
}

export async function getIssueByKey(issueKey) {
  const cleanKey = String(issueKey || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]+-\d+$/.test(cleanKey)) {
    throw new Error(`Invalid Jira issue key format: "${issueKey}".`);
  }

  const res = await api.asUser().requestJira(
    route`/rest/api/3/issue/${cleanKey}?fields=summary,description,status,labels,created,issuetype,priority,project`,
    { headers: { Accept: 'application/json' } }
  );

  if (!res.ok) throw await parseJiraError(res, `get issue ${cleanKey}`);
  return normalizeIssue(await res.json());
}

/**
 * Queries live open maintenance issues for an asset via POST /rest/api/3/search/jql
 * and merges currentIssue (if open) for eventual-consistency safety.
 */
export async function findOpenMaintenanceIssuesForAsset({ assetId, projectKey = null, currentIssue = null }) {
  const cleanAsset = sanitizeAssetId(assetId);
  if (!cleanAsset) {
    throw new Error(`Invalid assetId "${assetId}". Expected 3-20 alphanumeric/hyphen characters.`);
  }
  const cleanProject = projectKey ? sanitizeProjectKey(projectKey) : null;

  const baseClause = `(labels = "asset-${cleanAsset}" OR text ~ "\\"${cleanAsset}\\"") AND statusCategory != Done`;
  const jql = cleanProject
    ? `project = "${cleanProject}" AND ${baseClause} ORDER BY created ASC`
    : `${baseClause} ORDER BY created ASC`;

  const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ jql, maxResults: 30, fields: SEARCH_FIELDS })
  });

  if (!res.ok) throw await parseJiraError(res, `JQL search for ${cleanAsset}`);

  const data = await res.json();
  const byKey = new Map();
  for (const raw of data.issues || []) {
    const norm = normalizeIssue(raw);
    if (norm.key) byKey.set(norm.key, norm);
  }

  if (currentIssue && currentIssue.key && String(currentIssue.statusCategory || '').toLowerCase() !== 'done') {
    byKey.set(currentIssue.key, currentIssue);
  }

  return [...byKey.values()];
}

export async function findAllOpenFleetIssues(projectKey) {
  const cleanProject = sanitizeProjectKey(projectKey);
  if (!cleanProject) return [];

  const jql = `project = "${cleanProject}" AND statusCategory != Done ORDER BY created ASC`;
  const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ jql, maxResults: 50, fields: SEARCH_FIELDS })
  });

  if (!res.ok) throw await parseJiraError(res, `fleet scan for ${cleanProject}`);
  const data = await res.json();
  return (data.issues || []).map(normalizeIssue);
}

export async function findExistingDemoTickets(projectKey) {
  const cleanProject = sanitizeProjectKey(projectKey);
  if (!cleanProject) return [];

  const jql = `project = "${cleanProject}" AND labels = "deferralguard-demo" ORDER BY created ASC`;
  const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ jql, maxResults: 20, fields: SEARCH_FIELDS })
  });

  if (!res.ok) return [];
  const data = await res.json();
  return (data.issues || []).map(normalizeIssue);
}

export async function resolveSafeIssueTypeAndLinkType(projectKey) {
  const cleanProject = sanitizeProjectKey(projectKey);
  if (!cleanProject) throw new Error(`Invalid Jira project key: "${projectKey}".`);

  const [projRes, linkRes] = await Promise.all([
    api.asUser().requestJira(route`/rest/api/3/project/${cleanProject}`, { headers: { Accept: 'application/json' } }),
    api.asUser().requestJira(route`/rest/api/3/issueLinkType`, { headers: { Accept: 'application/json' } })
  ]);

  if (!projRes.ok) throw await parseJiraError(projRes, `project lookup for ${cleanProject}`);
  if (!linkRes.ok) throw await parseJiraError(linkRes, 'issue link type lookup');

  const projData = await projRes.json();
  const linkData = await linkRes.json();

  const standardTypes = (projData.issueTypes || []).filter((it) => !it.subtask);
  if (standardTypes.length === 0) throw new Error(`Project ${cleanProject} has no non-subtask issue types.`);
  const issueType = standardTypes.find((it) => String(it.name || '').toLowerCase() === 'task') || standardTypes[0];

  const linkTypes = linkData.issueLinkTypes || [];
  if (linkTypes.length === 0) throw new Error('No Jira issue link types found on this site.');
  const linkType = linkTypes.find((lt) => String(lt.name || '').toLowerCase() === 'relates') || linkTypes[0];

  return { issueType, linkType };
}

async function createJiraIssue({ projectKey, issueTypeId, summary, adfDescription, labels = [] }) {
  const res = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        project: { key: projectKey },
        issuetype: { id: issueTypeId },
        summary: String(summary).slice(0, 250),
        description: adfDescription,
        labels
      }
    })
  });
  if (!res.ok) throw await parseJiraError(res, `create issue in ${projectKey}`);
  return res.json();
}

async function linkJiraIssues({ inwardIssueKey, outwardIssueKey, linkTypeName }) {
  const res = await api.asUser().requestJira(route`/rest/api/3/issueLink`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: { name: linkTypeName },
      inwardIssue: { key: inwardIssueKey },
      outwardIssue: { key: outwardIssueKey }
    })
  });
  if (!res.ok) throw await parseJiraError(res, `link ${inwardIssueKey} -> ${outwardIssueKey}`);
}

async function postAdfComment({ issueKey, adfBody }) {
  const res = await api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: adfBody })
  });
  if (!res.ok) throw await parseJiraError(res, `post audit comment on ${issueKey}`);
  return res.json();
}

/**
 * Parallel 3-ticket AOG Recovery Bundle ([AOG-Dispatch], [AOG-Parts], [AOG-Ops]),
 * followed by parallel 3 issueLinks + 1 ADF regulatory audit comment.
 */
export async function createAogRecoveryBundle({ projectKey, sourceIssueKey, assetId, evaluation }) {
  const cleanProject = sanitizeProjectKey(projectKey);
  if (!cleanProject) throw new Error(`Invalid target projectKey: "${projectKey}".`);

  const { issueType, linkType } = await resolveSafeIssueTypeAndLinkType(cleanProject);
  const ruleIds = (evaluation.matchedRules || []).map((r) => r.ruleId).join(', ') || 'EXPIRED-MEL';
  const burnStr = `$${Number(evaluation.estimatedAogBurnPerHourUsd || 0).toLocaleString('en-US')}/hr`;

  const deferralsBullets = (evaluation.activeDeferrals || []).map(
    (d) => `${d.issueKey}: ${d.melCode} (${d.title}) | Cat ${d.category} | ${d.isExpired ? 'EXPIRED' : `${d.remainingHours}h remaining`}`
  );
  const ruleBullets = (evaluation.matchedRules || []).map(
    (r) => `${r.ruleId} (${r.verdict}): ${r.title} — ${r.citation}`
  );

  const dispatchDesc = buildAdfDocument([
    {
      heading: `Emergency MEL Rectification — ${assetId} (${evaluation.asset?.model || ''})`,
      paragraphs: [
        evaluation.dispatchBrief,
        `Hub: ${evaluation.asset?.hub || 'N/A'} | Next Departure: ${evaluation.asset?.nextDeparture || 'N/A'} | AOG Burn: ${burnStr}`
      ]
    },
    { heading: 'Active Conflicting / Expired MEL Deferrals', bullets: deferralsBullets },
    { heading: 'Triggered Compound Rules', bullets: ruleBullets.length > 0 ? ruleBullets : ['Expired MEL repair window'] }
  ]);

  const partsDesc = buildAdfDocument([
    {
      heading: `Priority Spare Part Expedite — ${assetId}`,
      paragraphs: [
        `Source Defect: ${sourceIssueKey} | Hub: ${evaluation.asset?.hub || 'N/A'} | Projected 4h Delay Cost: $${Number(evaluation.projected4HrDelayCostUsd || 0).toLocaleString('en-US')}`
      ],
      bullets: [
        'Locate AOG pool serviceable LRU for at least one conflicting MEL item.',
        'Authorize counter-to-counter / courier expedite to ' + (evaluation.asset?.hub || 'station') + '.',
        ...deferralsBullets
      ]
    }
  ]);

  const opsDesc = buildAdfDocument([
    {
      heading: `Flight Reassignment & Crew Notification — ${assetId}`,
      paragraphs: [
        `Verdict: ${evaluation.verdict} | Next Departure: ${evaluation.asset?.nextDeparture || 'N/A'}`,
        `Context Plot Twist Caught: ${evaluation.contextTwistDetected ? 'YES — single-ticket view appeared cleared, cross-ticket JQL caught compound conflict.' : 'No'}`
      ],
      bullets: [
        'Issue immediate dispatch hold in Flight Operations & EFB.',
        'Evaluate standby tail swap and notify flight crew & cargo/dispatch control.',
        'Close one conflicting MEL ticket and refresh DeferralGuard to verify CLEARED_TO_DISPATCH.'
      ]
    }
  ]);

  const [dispatchIssue, partsIssue, opsIssue] = await Promise.all([
    createJiraIssue({
      projectKey: cleanProject,
      issueTypeId: issueType.id,
      summary: `[AOG-Dispatch] Emergency MEL Rectification — ${assetId} (${ruleIds})`,
      adfDescription: dispatchDesc,
      labels: ['aog-recovery', `asset-${assetId}`]
    }),
    createJiraIssue({
      projectKey: cleanProject,
      issueTypeId: issueType.id,
      summary: `[AOG-Parts] Priority Spare Part Expedite — ${assetId}`,
      adfDescription: partsDesc,
      labels: ['aog-recovery', `asset-${assetId}`]
    }),
    createJiraIssue({
      projectKey: cleanProject,
      issueTypeId: issueType.id,
      summary: `[AOG-Ops] Flight Reassignment & Crew Notification — ${assetId}`,
      adfDescription: opsDesc,
      labels: ['aog-recovery', `asset-${assetId}`]
    })
  ]);

  const createdIssues = [
    { key: dispatchIssue.key, id: dispatchIssue.id, role: 'AOG-Dispatch', url: `/browse/${dispatchIssue.key}` },
    { key: partsIssue.key, id: partsIssue.id, role: 'AOG-Parts', url: `/browse/${partsIssue.key}` },
    { key: opsIssue.key, id: opsIssue.id, role: 'AOG-Ops', url: `/browse/${opsIssue.key}` }
  ];

  const auditCommentAdf = buildAdfDocument([
    {
      heading: `DeferralGuard AOG Recovery Bundle Launched — ${assetId} (${evaluation.verdict})`,
      paragraphs: [
        evaluation.dispatchBrief,
        `Issue Type: ${issueType.name} | Link Type: ${linkType.name} | AOG Burn: ${burnStr}`
      ],
      bullets: [
        `[AOG-Dispatch]: ${dispatchIssue.key}`,
        `[AOG-Parts]: ${partsIssue.key}`,
        `[AOG-Ops]: ${opsIssue.key}`,
        ...ruleBullets
      ]
    }
  ]);

  await Promise.all([
    linkJiraIssues({ inwardIssueKey: dispatchIssue.key, outwardIssueKey: sourceIssueKey, linkTypeName: linkType.name }),
    linkJiraIssues({ inwardIssueKey: partsIssue.key, outwardIssueKey: sourceIssueKey, linkTypeName: linkType.name }),
    linkJiraIssues({ inwardIssueKey: opsIssue.key, outwardIssueKey: sourceIssueKey, linkTypeName: linkType.name }),
    postAdfComment({ issueKey: sourceIssueKey, adfBody: auditCommentAdf })
  ]);

  return {
    projectKey: cleanProject,
    issueTypeUsed: issueType.name,
    linkTypeUsed: linkType.name,
    createdIssues
  };
}

export async function createDemoMaintenanceTicket({ projectKey, demoTicket }) {
  const cleanProject = sanitizeProjectKey(projectKey);
  const { issueType } = await resolveSafeIssueTypeAndLinkType(cleanProject);
  const adfDescription = buildAdfDocument([
    {
      heading: `MEL Maintenance Log — ${demoTicket.assetId} (${demoTicket.melCode})`,
      paragraphs: [demoTicket.description]
    }
  ]);

  const created = await createJiraIssue({
    projectKey: cleanProject,
    issueTypeId: issueType.id,
    summary: demoTicket.summary,
    adfDescription,
    labels: demoTicket.labels || ['deferralguard-demo']
  });

  return {
    key: created.key,
    id: created.id,
    assetId: demoTicket.assetId,
    melCode: demoTicket.melCode,
    summary: demoTicket.summary,
    url: `/browse/${created.key}`
  };
}
