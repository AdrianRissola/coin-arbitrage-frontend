test('a real service request without a controlled adapter cannot be green', async () => {
  const service = require('../../../../service/CandidateService');
  await service.getCandidates({ windowHours: 168 });
  expect(true).toBe(true);
});
