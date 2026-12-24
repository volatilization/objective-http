import adam from 'objective-gen';
import request from '../request/request.js';
import traceRequest from './traceRequest.js';

// Composition point of the client tracing tree. Spread adam inline like the
// main barrel does, so everything the tracing mixins hand out descends from
// one primordial object. Compose a traced request by spreading this over the
// concrete request and injecting tracer/propagator as data fields.

export default {
    request: {
        traceRequest: { ...adam, ...request, ...traceRequest },
    },
};
