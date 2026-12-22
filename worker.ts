import { encode, decode } from "./codec";
self.onmessage = ({ data }) => {
  try {
    self.postMessage({
      result: data.encode ? encode(data.input) : decode(data.input),
    });
  } catch (e) {
    self.postMessage({ error: (e as Error).message });
  }
};
