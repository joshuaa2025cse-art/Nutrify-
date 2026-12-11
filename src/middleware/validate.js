function validateBody(rules) {
    return (req, res, next) => {
        const body = req.body || {};
        for (const [field, rule] of Object.entries(rules)) {
            const val = body[field];

            if (rule.required && (val === undefined || val === null || val === "")) {
                return res.status(400).json({ message: `${field} is required` });
            }
            if (val === undefined || val === null || val === "") {
                continue;
            }

            if (rule.type === "number") {
                const num = Number(val);
                if (!Number.isFinite(num)) {
                    return res.status(400).json({ message: `${field} must be a valid number` });
                }
                if (rule.min !== undefined && num < rule.min) {
                    return res.status(400).json({ message: `${field} must be at least ${rule.min}` });
                }
                if (rule.max !== undefined && num > rule.max) {
                    return res.status(400).json({ message: `${field} must be at most ${rule.max}` });
                }
            } else if (rule.type === "string") {
                if (typeof val !== "string") {
                    return res.status(400).json({ message: `${field} must be text` });
                }
                const trimmed = val.trim();
                if (rule.minLength !== undefined && trimmed.length < rule.minLength) {
                    return res.status(400).json({ message: `${field} must be at least ${rule.minLength} characters` });
                }
                if (rule.maxLength !== undefined && trimmed.length > rule.maxLength) {
                    return res.status(400).json({ message: `${field} must be under ${rule.maxLength} characters` });
                }
            } else if (rule.type === "array") {
                if (!Array.isArray(val) || (rule.minItems && val.length < rule.minItems)) {
                    return res.status(400).json({ message: `${field} must contain at least ${rule.minItems || 1} item(s)` });
                }
            }

            if (rule.enum && !rule.enum.includes(val)) {
                return res.status(400).json({ message: `${field} must be one of: ${rule.enum.join(", ")}` });
            }

            if (rule.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).trim())) {
                return res.status(400).json({ message: `${field} must be a valid email address` });
            }
        }
        return next();
    };
}

module.exports = { validateBody };
