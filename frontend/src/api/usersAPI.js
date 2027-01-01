import { BASE_URL, jsonHeaders, handleResponse } from "./http";

const USERS_URL = `${BASE_URL}/users`;

const usersAPI = {
  create: (nickname) =>
    fetch(USERS_URL, {
      method: "POST",
      headers: jsonHeaders,
      credentials: "include",
      body: JSON.stringify({ nickname }),
    }).then(handleResponse),

  getById: (id) =>
    fetch(`${USERS_URL}/${id}`, {
      credentials: "include",
    }).then(handleResponse),

  update: (id, nickname) =>
    fetch(`${USERS_URL}/${id}`, {
      method: "PATCH",
      headers: jsonHeaders,
      credentials: "include",
      body: JSON.stringify({ nickname }),
    }).then(handleResponse),
};

export default usersAPI;
