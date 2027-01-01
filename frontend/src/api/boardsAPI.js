import { BASE_URL, jsonHeaders, handleResponse } from "./http";

const BOARDS_URL = `${BASE_URL}/boards`;

const boardsAPI = {
  getAll: () =>
    fetch(BOARDS_URL, {
      credentials: "include",
    }).then(handleResponse),

  getById: (id) =>
    fetch(`${BOARDS_URL}/${id}`, {
      credentials: "include",
    }).then(handleResponse),

  create: (name, createdBy) =>
    fetch(BOARDS_URL, {
      method: "POST",
      headers: jsonHeaders,
      credentials: "include",
      body: JSON.stringify({ name, createdBy }),
    }).then(handleResponse),

  update: (id, data) =>
    fetch(`${BOARDS_URL}/${id}`, {
      method: "PATCH",
      headers: jsonHeaders,
      credentials: "include",
      body: JSON.stringify(data),
    }).then(handleResponse),

  delete: (id) =>
    fetch(`${BOARDS_URL}/${id}`, {
      method: "DELETE",
      credentials: "include",
    }).then(handleResponse),
};

export default boardsAPI;
