import React from 'react';
import { RequestRow } from '../../src/components/RequestRow';
import { Empty, Screen } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { t } from '../../src/i18n';

/** Inquiries I sent, newest first. There are no booking statuses: bookings happen on WhatsApp. */
export default function MyInquiries() {
  const { requests } = useStore();
  const mine = requests.filter((r) => r.direction === 'sent').sort((a, b) => b.createdAt - a.createdAt);
  return (
    <Screen edges={[]}>
      {mine.length ? (
        mine.map((r) => <RequestRow key={r.id} r={r} />)
      ) : (
        <Empty icon="chatbox-ellipses-outline" title={t('requests_index.no_requests')} text={t('requests_index.requests_you_send_to_photographers')} />
      )}
    </Screen>
  );
}
