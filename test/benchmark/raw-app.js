import { createBusinessObject } from './endpoints.js';

function delay(ms) {
    return new Promise((resolve) => {
        setTimeout(resolve, ms);
    });
}

// The same /fast and /slow endpoints as the library-based app, written
// directly against Bun.serve with no wrapper layers.
function createRawApp({ port, waitFast, waitSlow, objects }) {
    let sequence = 0;

    function handle(kind, waitMs) {
        const businessObject = createBusinessObject(++sequence, kind, objects);

        return delay(waitMs).then(() =>
            Response.json(businessObject, {
                status: 200,
                headers: { 'content-type': 'application/json' },
            }),
        );
    }

    const server = Bun.serve({
        development: false,
        port,
        hostname: '127.0.0.1',
        routes: {
            '/fast': () => handle('fast', waitFast),
            '/slow': () => handle('slow', waitSlow),
        },
    });

    return {
        start() {
            return Promise.resolve({ stop: () => server.stop(true) });
        },
    };
}

export { createRawApp };
