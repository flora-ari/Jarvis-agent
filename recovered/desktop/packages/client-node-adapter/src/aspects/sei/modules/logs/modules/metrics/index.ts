import { LogsSentryClient } from '../sentry/modules/client/index';
import { Scope, metrics as public_api_namespaceObject } from '@sentry/core';
import { __decorate, __metadata } from 'tslib';
import { inject, injectable } from 'inversify';







class SentryMetricsSink {
    push(points, environment) {
        if (points.length === 0) {
            return;
        }
        const scope = new Scope();
        scope.setClient(this.client.resolve(environment));
        for (const point of points){
            const record = public_api_namespaceObject[point.type === 'counter' ? 'count' : point.type];
            record(point.name, point.value, {
                attributes: point.attributes,
                scope,
                ...point.unit === undefined ? {} : {
                    unit: point.unit
                }
            });
        }
    }
}
__decorate([
    inject(LogsSentryClient),
    __metadata("design:type", typeof LogsSentryClient === "undefined" ? Object : LogsSentryClient)
], SentryMetricsSink.prototype, "client", void 0);
SentryMetricsSink = __decorate([
    injectable()
], SentryMetricsSink);

;

export { SentryMetricsSink };
