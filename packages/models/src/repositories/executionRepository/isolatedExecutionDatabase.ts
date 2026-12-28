const isolatedTarget =
  /^postgres(?:ql)?:\/\/(?:[^/?#@\s]+@)?127\.0\.0\.1:36435\/ordine_pipeline_v2_r5$/u;

export const isolatedExecutionDatabase = (url: string | undefined) => {
  if (!url || !isolatedTarget.test(url)) {
    throw new Error(
      "Set ORDINE_EXECUTION_TEST_DATABASE_URL to the isolated execution test database",
    );
  }

  return url;
};
