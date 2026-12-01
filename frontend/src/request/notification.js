let notificationApi;
let defaults = {};

export const bindNotificationApi = (api) => {
  notificationApi = api;
};

export const notification = {
  config(options) {
    defaults = { ...defaults, ...options };
  },
  success(options) {
    notificationApi?.success({ ...defaults, ...options });
  },
  error(options) {
    notificationApi?.error({ ...defaults, ...options });
  },
  warning(options) {
    notificationApi?.warning({ ...defaults, ...options });
  },
};
