const endpoint = require('./endpoint');
const endpoints = require('./endpoints');

module.exports = {
    endpoint,
    endpoints: { ...endpoint, ...endpoints },
};
