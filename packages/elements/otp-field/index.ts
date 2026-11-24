import { OtpField } from './schema'

export { OtpField }
export default OtpField

declare global {
  interface HTMLElementTagNameMap {
    'otp-field': InstanceType<typeof OtpField>
  }
}
