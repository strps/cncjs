// Formats everything except the title as plain text.
const formatBody = ({ message, port, job }) => [
  message,
  job && `${job.name} (line ${job.line} of ${job.total})`,
  port,
].filter(Boolean).join('\n');

export default formatBody;
