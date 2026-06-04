export function getMessage(err: unknown, fallback = 'Server error') {
  return err instanceof Error ? err.message : fallback;
}

export function isValidationError(message: string) {
  return (
    message.includes('required') ||
    message.includes('valid') ||
    message.includes('cannot be null')
  );
}
