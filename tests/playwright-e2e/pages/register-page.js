export class RegisterPage {
  constructor(page) {
    this.name = page.getByTestId('register-name');
    this.email = page.getByTestId('register-email');
    this.password = page.getByTestId('register-password');
    this.submit = page.getByTestId('register-submit');
    this.nameError = page.getByTestId('field-error-name');
    this.emailError = page.getByTestId('field-error-email');
    this.passwordError = page.getByTestId('field-error-password');
  }

  async signUp({ name, email, password }) {
    await this.name.fill(name);
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }
}
