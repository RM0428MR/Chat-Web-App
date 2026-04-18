type ClassValue = string | number | null | false | undefined | Record<string, boolean>;

export const cx = (...values: ClassValue[]): string => {
    const classes: string[] = [];
    for (const value of values) {
        if (!value) continue;
        if (typeof value === "string" || typeof value === "number") {
            classes.push(String(value));
        } else if (typeof value === "object") {
            for (const key of Object.keys(value)) {
                if (value[key]) classes.push(key);
            }
        }
    }
    return classes.join(" ");
};
