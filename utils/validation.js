const mongoose = require('mongoose');

const isValidObjectId = (value) => mongoose.isValidObjectId(value);

const getPagination = (page = 1, limit = 20, maxLimit = 50) => {
  const parsedPage = Number.parseInt(page, 10);
  const parsedLimit = Number.parseInt(limit, 10);

  return {
    page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
    limit: Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.min(parsedLimit, maxLimit)
      : Math.min(20, maxLimit),
  };
};

module.exports = { getPagination, isValidObjectId };
