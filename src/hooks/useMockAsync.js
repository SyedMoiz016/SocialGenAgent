import { useCallback, useState } from "react";

export function useMockAsync(action) {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);

  const run = useCallback(
    async (...args) => {
      setLoading(true);
      try {
        const result = await action(...args);
        setData(result);
        return result;
      } finally {
        setLoading(false);
      }
    },
    [action]
  );

  return { loading, data, run };
}
