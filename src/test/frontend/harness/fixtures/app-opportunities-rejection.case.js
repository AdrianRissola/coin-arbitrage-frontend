import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { prepareApps } from '../../support/app-runtime';
import { candidates } from '../../support/ui-fixtures';

let createApp;
beforeAll(async () => {
  createApp = await prepareApps();
});

test('real App opportunities navigation contains failure and allows retry', async () => {
  const app = createApp({
    transport: { candidates: [{ reject: true }, { data: candidates() }] },
  });
  await app.open();
  userEvent.click(screen.getByRole('link', { name: 'Opportunities' }));
  expect(await screen.findByText('Candidates service is not available')).toBeInTheDocument();
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: 'Find' }));
  await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  expect(screen.queryByText('Candidates service is not available')).not.toBeInTheDocument();
});
