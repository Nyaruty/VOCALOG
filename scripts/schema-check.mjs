
const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b)

export function validDate(value) {
  const d = new Date(value)
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(d.valueOf())
    && d.toISOString().slice(0,10) === value
}

const types = {
  string: x => typeof x === "string",
  object: x => x !== null && typeof x === "object" && !Array.isArray(x),
  array: Array.isArray,
  integer: Number.isInteger,
  boolean: x => typeof x === "boolean",
  null: x => x === null
}

const supported = new Set("$schema type properties required anyOf allOf if then contains enum const minLength pattern format minItems maxItems uniqueItems items minimum".split(" "))
const checks = {
  date: validDate,
  uri: value => {
    if (!URL.canParse(value)) return false
    const url = new URL(value)
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
  }
}

export function validateSchema(schema,value,path="$") {
  for (const key of Object.keys(schema)) if (!supported.has(key)) throw Error("Unsupported schema keyword: "+key)
  const errors = []
  const check = (ok,message) => { if (!ok) errors.push(path+" "+message) }
  const valid = (sub) => validateSchema(sub,value,path).length === 0
  if (schema.type && !types[schema.type](value)) return [path+" must be "+schema.type]
  if (schema.enum) check(schema.enum.some(x=>equal(x,value)),"must be an enum value")
  if ("const" in schema) check(equal(schema.const,value),"must equal "+schema.const)
  if (schema.anyOf) check(schema.anyOf.some(valid),"does not match any permitted shape")
  if (schema.allOf) for (const sub of schema.allOf) errors.push(...validateSchema(sub,value,path))
  if (schema.if && schema.then && valid(schema.if)) errors.push(...validateSchema(schema.then,value,path))
  if (types.object(value)) {
    for (const key of schema.required || []) check(Object.hasOwn(value,key),"is missing "+key)
    for (const [key,sub] of Object.entries(schema.properties || {})) {
      if (Object.hasOwn(value,key)) errors.push(...validateSchema(sub,value[key],path+"."+key))
    }
  }
  if (typeof value === "string") {
    if (schema.minLength !== undefined) check([...value].length >= schema.minLength,"is too short")
    if (schema.pattern) check(new RegExp(schema.pattern).test(value),"has invalid pattern")
    if (schema.format) check(checks[schema.format](value),"has invalid "+schema.format+" format")
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined) check(value.length >= schema.minItems,"has too few items")
    if (schema.maxItems !== undefined) check(value.length <= schema.maxItems,"has too many items")
    if (schema.uniqueItems) check(!value.some((x,i)=>value.slice(0,i).some(y=>equal(x,y))),"has duplicate items")
    if (schema.contains) check(value.some(item=>!validateSchema(schema.contains,item).length),"has no matching item")
    if (schema.items) value.forEach((item,i)=>errors.push(...validateSchema(schema.items,item,path+"["+i+"]")))
  }
  if (typeof value === "number" && schema.minimum !== undefined) check(value >= schema.minimum,"is below minimum")
  return errors
}
