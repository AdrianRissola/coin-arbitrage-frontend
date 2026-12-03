import React from 'react';
import { render, screen } from '@testing-library/react';
import { seedStorage } from '../../support/ui-fixtures';
import { installTransport, loadViews } from '../../support/ui-runtime';

let views;
beforeAll(async () => {
  views = await loadViews();
});

test('actual candidates view contains rejection and stops loading', async () => {
  seedStorage();
  installTransport({ candidates: [{ reject: true }] });
  render(<views.CandidatesView />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Candidates service is not available');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
