import { server as assembleServer } from '../assemble.js';
import bunServer from './server/server.js';
import endpoint from './server/endpoint/endpoint.js';
import endpoints from './server/endpoint/endpoints.js';
import request from './server/request/request.js';
import bufferRequest from './server/request/buffer/bufferRequest.js';
import response from './server/response/response.js';
import bufferResponse from './server/response/buffer/bufferResponse.js';

export const server = assembleServer({
    server: bunServer,
    endpoint,
    endpoints,
    request,
    bufferRequest,
    response,
    bufferResponse,
});

export { default as client } from '../client/index.js';
