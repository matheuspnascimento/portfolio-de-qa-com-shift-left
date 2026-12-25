// Com BASE_URL externa, as credenciais do administrador podem vir do ambiente.
const external = Boolean(process.env.BASE_URL);

export const ADMIN = {
  email: (external && process.env.ADMIN_EMAIL) || 'admin@lojaqa.test',
  password: (external && process.env.ADMIN_PASSWORD) || 'Admin1234',
};
