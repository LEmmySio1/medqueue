import * as bcrypt from 'bcryptjs'; // or 'bcrypt-ts'

const hash = async (password: string) => {
    const saltRounds = 12; // Recommended value is 10+
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    return hashedPassword;
};

const verify = async (password: string, hashedPassword: string): Promise<boolean> => {
    const isMatch = await bcrypt.compare(password, hashedPassword);
    return isMatch;
};

const generateRandom = (
    length: number = 16,
    withUppercase: boolean = true,
    withNumbers: boolean = true,
    withSymbols: boolean = true,
) => {
    const lowercaseChars = 'abcdefghijklmnopqrstuvwxyz';
    const uppercaseChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numberChars = '0123456789';
    const symbolChars = "!@#$%^&*()-_=+[]{}|;:',.<>/?";

    let availableChars = lowercaseChars;
    if (withUppercase) availableChars += uppercaseChars;
    if (withNumbers) availableChars += numberChars;
    if (withSymbols) availableChars += symbolChars;

    if (availableChars.length === 0) {
        throw new Error('No character types selected for password generation.');
    }

    let password = '';
    for (let i = 0; i < length; i++) {
        const randomIndex = Math.floor(Math.random() * availableChars.length);
        password += availableChars[randomIndex];
    }

    // Ensure at least one character from each selected type is present (optional, but enhances strength)
    if (withUppercase && !/[A-Z]/.test(password)) {
        const randomIndex = Math.floor(Math.random() * password.length);
        password =
            password.substring(0, randomIndex) +
            uppercaseChars[Math.floor(Math.random() * uppercaseChars.length)] +
            password.substring(randomIndex + 1);
    }
    if (withNumbers && !/\d/.test(password)) {
        const randomIndex = Math.floor(Math.random() * password.length);
        password =
            password.substring(0, randomIndex) +
            numberChars[Math.floor(Math.random() * numberChars.length)] +
            password.substring(randomIndex + 1);
    }
    if (withSymbols && !/[!@#$%^&*()-_=+\[\]{}|;:',.<>/?]/.test(password)) {
        const randomIndex = Math.floor(Math.random() * password.length);
        password =
            password.substring(0, randomIndex) +
            symbolChars[Math.floor(Math.random() * symbolChars.length)] +
            password.substring(randomIndex + 1);
    }

    return password;
};

const strengthCheck = (password: string): number => {
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);
    const hasSpecialCharacters = /[!@#$%^&*]/.test(password);
    let strength = 0;
    if (hasUpperCase) {
        strength += 15;
    }
    if (hasLowerCase) {
        strength += 15;
    }
    if (hasNumbers) {
        strength += 15;
    }
    if (hasSpecialCharacters) {
        strength += 15;
    }
    if (password.length >= 8 && password.length < 12) {
        strength += 20;
    } else if (password.length > 12) {
        strength += 40;
    }
    return strength;
};

export const PasswordHelper = {
    generateRandom,
    strengthCheck,
    hash,
    verify,
};
