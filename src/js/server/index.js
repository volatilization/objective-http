import { server as assembleServer } from '../assemble.js';
import server from './server.js';
import endpoint from './endpoint/endpoint.js';
import endpoints from './endpoint/endpoints.js';
import request from './request/request.js';
import bufferRequest from './request/buffer/bufferRequest.js';
import response from './response/response.js';
import bufferResponse from './response/buffer/bufferResponse.js';

export default assembleServer({
    server,
    endpoint,
    endpoints,
    request,
    bufferRequest,
    response,
    bufferResponse,
});
