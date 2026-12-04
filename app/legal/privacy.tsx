import React from 'react';
import { LegalScreen } from '../../src/components/LegalScreen';
import { privacy } from '../../src/legal/content';

export default function Privacy() {
  return <LegalScreen doc={privacy} />;
}
