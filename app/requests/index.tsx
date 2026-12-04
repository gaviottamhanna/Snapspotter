import React, { useState } from 'react';
import { RequestRow } from '../../src/components/RequestRow';
import { Chip, Empty, Row, Screen } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { spacing } from '../../src/theme';
import { t } from '../../src/i18n';

export default function MyRequests() {
  const { requests } = useStore();
  const [filter, setFilter] = useState<'Active' | 'Past'>('Active');
  const mine = requests.filter((r) => r.direction === 'sent');
  const list = mine.filter((r) =>
    filter === 'Active' ? ['pending', 'offer_received', 'confirmed'].includes(r.status) : ['declined', 'cancelled', 'completed'].includes(r.status),
  );
  return (
    <Screen edges={[]}>
      <Row style={{ marginBottom: spacing.sm }}>
        <Chip label={t('requests_index.active')} selected={filter === 'Active'} onPress={() => setFilter('Active')} />
        <Chip label={t('requests_index.past')} selected={filter === 'Past'} onPress={() => setFilter('Past')} />
      </Row>
      {list.length ? list.map((r) => <RequestRow key={r.id} r={r} />) : <Empty icon="calendar-outline" title={t('requests_index.no_requests')} text={t('requests_index.requests_you_send_to_photographers')} />}
    </Screen>
  );
}
