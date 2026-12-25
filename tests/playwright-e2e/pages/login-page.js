export class LoginPage {
  constructor(page) {
    this.page = page;
    this.email = page.getByTestId('login-email');
    this.password = page.getByTestId('login-password');
    this.submit = page.getByTestId('login-submit');
    this.goRegister = page.getByTestId('go-register');
  }

  async signIn(email, password) {
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }

  /** Envia o formulário e devolve o status HTTP do login (sincroniza tentativas seguidas). */
  async attempt(email, password) {
    const response = this.page.waitForResponse(
      (r) => r.url().endsWith('/api/auth/login') && r.request().method() === 'POST',
    );
    await this.signIn(email, password);
    return (await response).status();
  }
}
