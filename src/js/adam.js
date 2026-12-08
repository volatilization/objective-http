const stateFieldNames = new WeakMap();

// Adam — the first object. Every assembled object in the library spreads it
// inline, so the whole origin chain descends from one primordial object.
export default Object.freeze({
    getStateFields() {
        return [];
    },

    getOrigin(proxy = this) {
        let fields = stateFieldNames.get(this);

        if (fields === undefined) {
            fields = [];

            for (let node = this; node; node = node.origin) {
                for (const field of node.getStateFields()) {
                    fields.push(field);
                }
            }

            stateFieldNames.set(this, fields);
        }

        const view = { ...(this.origin ?? this) };

        for (const field of fields) {
            view[field] = proxy[field];
        }

        return view;
    },
});
