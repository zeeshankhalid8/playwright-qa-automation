export async function runApiCleanups<TApi>(
  cleanups: Array<(api: TApi) => Promise<void>>,
  api: TApi,
): Promise<void> {
  const errors: unknown[] = [];

  for (const cleanup of cleanups.reverse()) {
    try {
      await cleanup(api);
    } catch (error) {
      errors.push(error);
    }
  }

  if (errors.length > 0) {
    throw new AggregateError(
      errors,
      'One or more test cleanup actions failed.',
    );
  }
}
