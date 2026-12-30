import request from 'superagent';
import ChannelError from './ChannelError';

const TIMEOUT = 5000;

// Reads one picture. A video stream never ends, so anything that is not a picture is refused.
const parseImage = (res, callback) => {
  const { statusCode, headers } = res;
  if (statusCode >= 400 || !/^image\//.test(headers['content-type'])) {
    res.destroy();
    const reason = statusCode >= 400 ? `HTTP ${statusCode}` : 'the URL does not return a picture';
    callback(Object.assign(new Error(), { reason }));
    return;
  }

  const chunks = [];
  res.on('data', chunk => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
};

// Gets the current picture of a network camera.
// The error does not contain the URL, because the URL can contain a password.
const takeSnapshot = async (url, { signal }) => {
  try {
    const req = request.get(url).timeout({ deadline: TIMEOUT }).buffer(true).parse(parseImage);
    signal.addEventListener('abort', () => req.abort());
    return (await req).body;
  } catch (err) {
    const reason = err.reason || (err.timeout && 'it did not respond in time') || err.code || 'invalid URL';
    throw new ChannelError(`Cannot get a picture from the camera: ${reason}`);
  }
};

export default takeSnapshot;
