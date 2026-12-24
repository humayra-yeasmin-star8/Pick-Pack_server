import { handle, HttpError, sendSuccess } from "../../lib/http.ts";
import { findVisibleProducts, listProducts } from "./products.service.ts";
import { parseProductQuery } from "./products.validation.ts";

const getAllProducts = handle(async (req, res) => {
  const query = parseProductQuery(req.query);
  if (!query.ok) throw new HttpError(400, "VALIDATION_ERROR", query.message);

  const { page, pageSize } = query.value;
  const { items, totalItems, exactMatch } = await listProducts(query.value);
  const totalPages = Math.ceil(totalItems / pageSize);
  sendSuccess(req, res, items, {
    ...(query.value.search ? { search: { exactMatch } } : {}),
    pagination: {
      page,
      pageSize,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  });
});

const getProductById = handle(async (req, res) => {
  const [product] = await findVisibleProducts([req.params.productId as string]);
  if (!product) throw new HttpError(404, "NOT_FOUND", "Product was not found.");
  sendSuccess(req, res, product);
});

export default { getAllProducts, getProductById };
