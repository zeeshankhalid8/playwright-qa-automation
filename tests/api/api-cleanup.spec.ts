import { expect, test } from '@playwright/test';
import { runApiCleanups } from '../fixtures/api-cleanup';

type MockApi = {
  delete: (resourceId: string) => Promise<void>;
};

test('runs registered cleanup actions after the test body fails', async () => {
  const deletedResources: string[] = [];
  const api: MockApi = {
    delete: async (resourceId) => {
      deletedResources.push(resourceId);
    },
  };
  const cleanups = [
    async (mockApi: MockApi) => mockApi.delete('first-resource'),
    async (mockApi: MockApi) => mockApi.delete('second-resource'),
  ];

  const failingTestBody = async () => {
    try {
      throw new Error('simulated test failure');
    } finally {
      await runApiCleanups(cleanups, api);
    }
  };

  await expect(failingTestBody()).rejects.toThrow('simulated test failure');
  expect(deletedResources).toEqual(['second-resource', 'first-resource']);
});

test('reports cleanup errors and continues running remaining actions', async () => {
  const deletedResources: string[] = [];
  const api: MockApi = {
    delete: async (resourceId) => {
      deletedResources.push(resourceId);
      if (resourceId === 'failing-resource') {
        throw new Error('mock delete failed');
      }
    },
  };
  const cleanups = [
    async (mockApi: MockApi) => mockApi.delete('remaining-resource'),
    async (mockApi: MockApi) => mockApi.delete('failing-resource'),
  ];

  await expect(runApiCleanups(cleanups, api)).rejects.toMatchObject({
    name: 'AggregateError',
    message: 'One or more test cleanup actions failed.',
  });
  expect(deletedResources).toEqual(['failing-resource', 'remaining-resource']);
});
