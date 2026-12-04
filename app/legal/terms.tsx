import React from 'react';
import { LegalScreen } from '../../src/components/LegalScreen';
import { terms } from '../../src/legal/content';

export default function Terms() {
  return <LegalScreen doc={terms} />;
}
