import React from 'react';
import { DynamicTable, Heading, Link, Lozenge, Stack, Text } from '@forge/react';

export const ActiveDeferralsTable = ({ deferrals = [], title = 'Active Cross-Ticket Deferrals on Asset' }) => {
  const safeDeferrals = deferrals || [];

  const head = {
    cells: [
      { key: 'issue', content: 'Jira Ticket', isSortable: true },
      { key: 'mel', content: 'MEL Code & Item', isSortable: true },
      { key: 'cat', content: 'Category' },
      { key: 'remaining', content: 'Time Remaining' },
      { key: 'status', content: 'Status' }
    ]
  };

  const rows = safeDeferrals.map((d) => ({
    key: `${d.issueKey}-${d.melCode}`,
    cells: [
      {
        key: `${d.issueKey}-${d.melCode}-iss`,
        content: d.isSimulated ? (
          <Lozenge appearance="inprogress">SIMULATED</Lozenge>
        ) : (
          <Link href={`/browse/${d.issueKey}`}>{d.issueKey}</Link>
        )
      },
      {
        key: `${d.issueKey}-${d.melCode}-mel`,
        content: <Text>{`${d.melCode} — ${d.title}`}</Text>
      },
      {
        key: `${d.issueKey}-${d.melCode}-cat`,
        content: <Lozenge>{`Cat ${d.category}`}</Lozenge>
      },
      {
        key: `${d.issueKey}-${d.melCode}-rem`,
        content: (
          <Lozenge appearance={d.isExpired ? 'removed' : d.remainingHours <= 24 ? 'moved' : 'success'}>
            {d.isExpired ? 'EXPIRED' : `${d.remainingHours}h left`}
          </Lozenge>
        )
      },
      {
        key: `${d.issueKey}-${d.melCode}-st`,
        content: <Lozenge>{d.status}</Lozenge>
      }
    ]
  }));

  return (
    <Stack space="space.100">
      <Heading as="h3" size="small">
        {title}
      </Heading>
      <DynamicTable
        head={head}
        rows={rows}
        rowsPerPage={10}
        emptyView={<Text color="color.text.subtle">No active MEL deferrals found for this tail number.</Text>}
      />
    </Stack>
  );
};
