const isEmpty = (value) => value === undefined || value === null || value === '';

// Validates the settings of a channel. An empty secret keeps the saved value.
// @return {object} The settings, limited to the fields that the channel declares.
const resolveConfig = (fields, input, saved) => {
  const config = {};

  fields.forEach(({ name, type, required, secret, options, when }) => {
    if (when && config[when.name] !== when.value) {
      return;
    }

    let value = input?.[name];
    if (secret && isEmpty(value)) {
      value = saved?.[name];
    }

    if (type === 'boolean') {
      config[name] = value === true;
      return;
    }
    if (type === 'text' && !isEmpty(value)) {
      value = String(value).trim();
    }
    if (isEmpty(value)) {
      if (required) {
        throw new Error(`The "${name}" field must not be empty`);
      }
      return;
    }

    if (type === 'select' && !options.includes(value)) {
      throw new Error(`The "${name}" field must be one of: ${options.join(', ')}`);
    }

    config[name] = type === 'number' ? Number(value) : String(value);
    if (Number.isNaN(config[name])) {
      throw new Error(`The "${name}" field must be a number`);
    }
  });

  return config;
};

export default resolveConfig;
