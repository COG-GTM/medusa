import { JoinerArgument, RemoteJoinerQuery } from "@medusajs/types"

type QueryNode = {
  __args?: Record<string, unknown>
  __directives?: Record<string, unknown>
  __fields?: string[]
  fields?: string[]
  isServiceAccess?: boolean
  [key: string]: unknown
}

type QueryReference = {
  property?: string
  fields?: string[]
  args?: JoinerArgument[]
  __args?: JoinerArgument[]
  directives?: unknown
}

type RemoteJoinerExpand = NonNullable<RemoteJoinerQuery["expands"]>[number]

export function toRemoteJoinerQuery(
  obj: object,
  variables: Record<string, unknown> = {}
): RemoteJoinerQuery {
  const remoteJoinerQuery: RemoteJoinerQuery = {
    alias: "",
    fields: [],
    expands: [],
  }

  let entryPoint = ""
  function extractRecursive(
    obj: QueryNode,
    parentName = "",
    isEntryPoint = true
  ) {
    for (const key of Object.keys(obj ?? {})) {
      const value = obj[key] as QueryNode

      const canExpand =
        typeof value === "object" &&
        !["fields", "__fields", "__args", "__directives"].includes(key) // TODO: deprecate "fields"

      if (!canExpand) {
        continue
      }

      const entityName = parentName ? `${parentName}.${key}` : key
      const variablesPath = !isEntryPoint
        ? `${entryPoint}${parentName ? "." + parentName : parentName}.${key}`
        : key

      if (isEntryPoint) {
        entryPoint = key
      }

      const currentVariables = variables[variablesPath]

      const expandObj: QueryReference = {
        property: entityName,
      }

      const reference: QueryReference = isEntryPoint
        ? remoteJoinerQuery
        : expandObj

      if (currentVariables) {
        reference.args = Object.entries(currentVariables).map(
          ([name, value]) => ({
            name,
            value,
          })
        )
      }

      if (value.__args) {
        reference.args = [
          ...(reference.__args || []),
          ...Object.entries(value.__args).map(([name, value]) => ({
            name,
            value,
          })),
        ]
      }

      if (value.__directives) {
        reference.directives = Object.entries(value.__directives).map(
          ([name, value]) => ({ name, value })
        )
      }

      if (value.__fields || value.fields) {
        reference.fields = value.__fields ?? value.fields
      }

      if (isEntryPoint) {
        if (value.isServiceAccess) {
          remoteJoinerQuery.service = key
        } else {
          remoteJoinerQuery.alias = key
        }
      } else {
        remoteJoinerQuery.expands!.push(expandObj as RemoteJoinerExpand)
      }

      extractRecursive(value, isEntryPoint ? "" : entityName, false)
    }

    return remoteJoinerQuery
  }

  return extractRecursive(obj as QueryNode)
}
