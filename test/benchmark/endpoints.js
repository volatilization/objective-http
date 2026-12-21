function delay(ms) {
    return new Promise((resolve) => {
        setTimeout(resolve, ms);
    });
}

function createBusinessObject(sequence, endpoint, objectCount) {
    const identity = {
        id: sequence,
        endpoint,
        requestId: `req-${sequence}-${endpoint}`,
    };
    const base = {
        ...identity,
        createdAt: Date.now(),
        version: 1,
    };
    const context = {
        ...base,
        flags: { benchmark: true, spread: true },
        labels: ['fast', 'slow', 'benchmark'],
    };
    const items = new Array(objectCount);

    for (let i = 0; i < objectCount; i++) {
        const itemBase = {
            index: i,
            sku: `SKU-${sequence}-${i}`,
            name: `item ${i}`,
            category: `cat-${i % 7}`,
        };
        const itemPriced = {
            ...itemBase,
            price: 100 + i,
            currency: 'USD',
        };
        const itemStock = {
            ...itemPriced,
            stock: (sequence + i) % 100,
            active: true,
        };

        items[i] = {
            ...itemStock,
            details: {
                ...itemStock,
                warehouse: `w-${i % 5}`,
                rating: (i % 5) + 1,
            },
        };
    }

    const summaryBase = {
        count: objectCount,
        endpoint,
        sequence,
    };
    const summary = {
        ...summaryBase,
        first: items[0]?.sku ?? null,
        last: items[items.length - 1]?.sku ?? null,
    };

    return {
        ...context,
        items,
        summary,
        meta: {
            ...context.flags,
            generatedAt: Date.now(),
        },
    };
}

function createEndpoints({ waitFast, waitSlow, objects }) {
    let sequence = 0;

    function createEndpoint(kind, waitMs) {
        return {
            route: {
                method: 'GET',
                path: `/${kind}`,
            },

            async handle() {
                const current = ++sequence;
                const businessObject = createBusinessObject(
                    current,
                    kind,
                    objects,
                );

                await delay(waitMs);

                return {
                    status: 200,
                    body: businessObject,
                };
            },
        };
    }

    return [createEndpoint('fast', waitFast), createEndpoint('slow', waitSlow)];
}

export { createBusinessObject, createEndpoints };
