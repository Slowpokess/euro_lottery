"""
Password Validators

Implements strong password requirements for security.
"""
from django.core.exceptions import ValidationError
from django.utils.translation import gettext_lazy as _
import re


class SpecialCharacterValidator:
    """
    Validate that password contains at least one special character.
    """
    def validate(self, password, user=None):
        if not re.search(r'[!@#$%^&*()_+\-=\[\]{};:"\\|,.<>/?]', password):
            raise ValidationError(
                _("Password must contain at least one special character."),
                code='password_no_special',
            )

    def get_help_text(self):
        return _("Your password must contain at least one special character.")


class ComplexityValidator:
    """
    Validate password complexity:
    - At least 10 characters
    - No common patterns
    - No sequential characters
    """
    def validate(self, password, user=None):
        if len(password) < 10:
            raise ValidationError(
                _("Password must be at least 10 characters long."),
                code='password_too_short',
            )

        # Check for sequential characters (e.g., "123", "abc")
        if self._has_sequential_chars(password):
            raise ValidationError(
                _("Password must not contain sequential characters."),
                code='password_sequential',
            )

        # Check for common patterns
        common_patterns = ['password', '12345678', 'qwerty', 'abc123']
        password_lower = password.lower()
        for pattern in common_patterns:
            if pattern in password_lower:
                raise ValidationError(
                    _("Password contains a common pattern."),
                    code='password_common_pattern',
                )

    def _has_sequential_chars(self, password, length=3):
        """Check for sequential characters (like '123' or 'abc')"""
        for i in range(len(password) - length + 1):
            substring = password[i:i+length]
            # Check numeric sequence
            if substring.isdigit():
                if all(int(substring[j]) + 1 == int(substring[j+1]) for j in range(length-1)):
                    return True
            # Check alphabetic sequence
            elif substring.isalpha():
                if all(ord(substring[j]) + 1 == ord(substring[j+1]) for j in range(length-1)):
                    return True
        return False

    def get_help_text(self):
        return _(
            "Your password must be at least 10 characters long, "
            "contain no sequential characters, and no common patterns."
        )


class NumericValidator:
    """
    Ensure password is not entirely numeric.
    """
    def validate(self, password, user=None):
        if password.isdigit():
            raise ValidationError(
                _("Password cannot be entirely numeric."),
                code='password_entirely_numeric',
            )

    def get_help_text(self):
        return _("Your password cannot be entirely numeric.")
