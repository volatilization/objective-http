import { client as assembleClient } from '../assemble.js';
import request from './request/request.js';
import bufferRequest from './request/buffer/bufferRequest.js';
import response from './response/response.js';
import bufferResponse from './response/buffer/bufferResponse.js';

export default assembleClient({
    request,
    bufferRequest,
    response,
    bufferResponse,
});
