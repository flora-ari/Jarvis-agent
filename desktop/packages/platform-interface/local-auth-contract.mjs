// Contract authority belongs to the coordinator/backend boundary; never duplicate its limits.
import contract from '../../../contracts/local-auth.schema.json' with { type: 'json' }
export const LOCAL_AUTH_OPERATION = contract['x-operation']
export const LOCAL_AUTH_REQUEST_SCHEMA = contract.$defs.request
export const LOCAL_AUTH_RESPONSE_SCHEMA = contract.$defs.response

const supportedKeywords = {
  string: new Set(['type', 'minLength', 'maxLength', 'description', 'title']),
  object: new Set(['type', 'properties', 'required', 'additionalProperties', 'description', 'title']),
}
export function assertSupportedLocalAuthSchema(schema) {
  const allowed = supportedKeywords[schema?.type]
  if (!allowed || Object.keys(schema).some(key => !allowed.has(key))) throw new TypeError('Unsupported local auth schema keyword or type')
  if (schema.type === 'string') {
    for (const key of ['minLength', 'maxLength']) if (schema[key] !== undefined && (!Number.isSafeInteger(schema[key]) || schema[key] < 0)) throw new TypeError('Unsupported local auth string bound')
  } else {
    if (schema.additionalProperties !== undefined && typeof schema.additionalProperties !== 'boolean') throw new TypeError('Unsupported local auth additionalProperties schema')
    if (schema.required !== undefined && (!Array.isArray(schema.required) || schema.required.some(key => typeof key !== 'string'))) throw new TypeError('Unsupported local auth required schema')
    for (const child of Object.values(schema.properties ?? {})) assertSupportedLocalAuthSchema(child)
  }
}
assertSupportedLocalAuthSchema(LOCAL_AUTH_REQUEST_SCHEMA)
assertSupportedLocalAuthSchema(LOCAL_AUTH_RESPONSE_SCHEMA)

function matches(schema, value) {
  if (schema.type === 'string') {
    if (typeof value !== 'string') return false
    let length = 0
    for (const _point of value) {
      length++
      if (length > (schema.maxLength ?? Infinity)) return false
    }
    return length >= (schema.minLength ?? 0)
  }
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false
    if ((schema.required ?? []).some(key => !Object.hasOwn(value, key))) return false
    if (schema.additionalProperties === false && Object.keys(value).some(key => !Object.hasOwn(schema.properties, key))) return false
    return Object.entries(schema.properties ?? {}).every(([key, child]) => !Object.hasOwn(value, key) || matches(child, value[key]))
  }
  return false
}
export function matchesLocalAuthSchema(schema, value) {
  assertSupportedLocalAuthSchema(schema)
  return matches(schema, value)
}
export function parseLocalCredentials(value) {
  if (!matches(LOCAL_AUTH_REQUEST_SCHEMA, value) || !value.username.trim()) throw new TypeError('Enter a valid local username and password')
  return { username: value.username.trim(), password: value.password }
}
export function parseLocalAuthResponse(value) {
  if (!matches(LOCAL_AUTH_RESPONSE_SCHEMA, value)) throw new TypeError('The local authentication service returned invalid credentials')
  return value
}
