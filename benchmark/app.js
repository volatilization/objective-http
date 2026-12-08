const { Readable } = require('node:stream');

const {
    server,
    endpoint: { endpoint, endpoints },
    request: {
        request,
        buffer: { bufferRequest, jsonBufferRequest },
    },
    response: {
        response,
        buffer: {
            bufferResponse,
            jsonBufferResponse,
            plainBufferResponse,
            errorBufferResponse,
        },
    },
} = require('../src/js/server');

const composedBufferRequest = { ...bufferRequest, origin: request };
const composedJsonBufferRequest = {
    ...jsonBufferRequest,
    origin: composedBufferRequest,
};
const composedBufferResponse = { ...bufferResponse, origin: response };
const composedJsonBufferResponse = {
    ...jsonBufferResponse,
    origin: composedBufferResponse,
};
const composedPlainBufferResponse = {
    ...plainBufferResponse,
    origin: composedBufferResponse,
};
const composedErrorResponse = {
    ...errorBufferResponse,
    origin: composedBufferResponse,
    errorMap: (error) => {
        if (error.cause?.code === 'ENDPOINT_NOT_IMPLEMENTED') {
            return 501;
        }

        if (error.cause?.code === 'INVALID_REQUEST') {
            return 400;
        }

        return 500;
    },
};

const chunkEndpoints = [
    {
        route: {
            method: 'GET',
            path: '/test',
        },

        handle() {
            return {
                status: 200,
                body: 'success',
            };
        },
    },
];

const jsonEndpoints = [
    {
        route: {
            method: 'GET',
            path: '/json/test',
        },

        handle({ query }) {
            return {
                status: 200,
                body: query,
            };
        },
    },
];

const pathEndpoints = [
    {
        route: {
            method: 'GET',
            path: '/users/:id',
        },

        handle({ pathParams }) {
            return {
                status: 200,
                body: `user ${pathParams.id}`,
            };
        },
    },
];

const streamEndpoints = [
    {
        route: {
            method: 'POST',
            path: '/users/:id/posts/:postId',
        },

        async handle({ pathParams, body }) {
            let size = 0;

            for await (const chunk of body) {
                size += chunk.length;
            }

            return {
                status: 200,
                body: Readable.from([
                    `user ${pathParams.id} post ${pathParams.postId} size ${size}`,
                ]),
            };
        },
    },
];

module.exports = (http) => {
    const composedEndpoints = {
        ...endpoints,
        origin: endpoint,
        request: request,
        response: response,
        all: []
            .concat(
                chunkEndpoints.map((implementation) => {
                    return {
                        ...endpoint,
                        request: composedBufferRequest,
                        response: composedPlainBufferResponse,
                        implementation,
                    };
                }),
            )
            .concat(
                jsonEndpoints.map((implementation) => {
                    return {
                        ...endpoint,
                        request: composedJsonBufferRequest,
                        response: composedJsonBufferResponse,
                        implementation,
                    };
                }),
            )
            .concat(
                pathEndpoints.map((implementation) => {
                    return {
                        ...endpoint,
                        request: composedBufferRequest,
                        response: composedPlainBufferResponse,
                        implementation,
                    };
                }),
            )
            .concat(
                streamEndpoints.map((implementation) => {
                    return {
                        ...endpoint,
                        request: request,
                        response: response,
                        implementation,
                    };
                }),
            ),
    }.init();

    return {
        ...server,
        endpoint: composedEndpoints,
        errorResponse: composedErrorResponse,
        options: { port: Number(process.env.PORT ?? 3000) },
        http,
    };
};
