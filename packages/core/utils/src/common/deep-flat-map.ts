import { isDefined } from "./is-defined"
import { isObject } from "./is-object"

/**
 * @description
 * This function is used to flatten nested objects and arrays
 *
 * @example
 *
 * ```ts
 * const data = {
 *   root_level_property: "root level",
 *   products: [
 *     {
 *       id: "1",
 *       name: "product 1",
 *       variants: [
 *         { id: "1.1", name: "variant 1.1" },
 *         { id: "1.2", name: "variant 1.2" },
 *       ],
 *     },
 *     {
 *       id: "2",
 *       name: "product 2",
 *       variants: [
 *         { id: "2.1", name: "variant 2.1" },
 *         { id: "2.2", name: "variant 2.2" },
 *       ],
 *     },
 *   ],
 * }
 *
 * const flat = deepFlatMap(
 *   data,
 *   "products.variants",
 *   ({ root_, products, variants }) => {
 *     return {
 *       root_level_property: root_.root_level_property,
 *       product_id: products.id,
 *       product_name: products.name,
 *       variant_id: variants.id,
 *       variant_name: variants.name,
 *     }
 *   }
 * )
 * ```
 */

export function deepFlatMap<TResult>(
  data: unknown,
  path: string,
  callback: (context: Record<string, any>) => TResult
): TResult[] {
  const ROOT_LEVEL = "root_"
  const keys = path.split(".")
  keys.unshift(ROOT_LEVEL)

  const lastKey = keys[keys.length - 1]
  const stack: {
    element: unknown
    path: string[]
    context: Record<string, any>
  }[] = [{ element: { [ROOT_LEVEL]: data }, path: keys, context: {} }]

  const results: TResult[] = []
  while (stack.length > 0) {
    const { element, path, context } = stack.shift()!
    const currentKey = path[0]
    const remainingPath = path.slice(1)
    const current = (element as Record<string, unknown> | undefined)?.[
      currentKey
    ]

    if (!isDefined(current)) {
      callback({ ...context })
      continue
    }

    if (remainingPath.length === 0) {
      if (Array.isArray(current)) {
        current.forEach((item) => {
          results.push(callback({ ...context, [lastKey]: item }))
        })
      } else if (isObject(current)) {
        results.push(callback({ ...context, [lastKey]: current }))
      }
    } else {
      if (Array.isArray(current)) {
        if (current.length === 0) {
          callback({ ...context })
          continue
        }

        current.forEach((item) => {
          stack.push({
            element: item,
            path: remainingPath,
            context: { ...context, [currentKey]: item },
          })
        })
      } else if (isObject(current)) {
        stack.push({
          element: current,
          path: remainingPath,
          context: { ...context, [currentKey]: current },
        })
      }
    }
  }
  return results
}
