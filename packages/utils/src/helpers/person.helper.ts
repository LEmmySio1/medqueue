const validateName = (
    firstName: string,
    lastName: string,
    middleName?: string | undefined,
): { valid: boolean; message: string } => {
    //length constraints
    if (firstName.trim().length < 2 || firstName.trim().length > 50) {
        return { valid: false, message: 'First name must at least 2 characters' };
    }

    //length constraints
    if (lastName.trim().length < 2 || lastName.trim().length > 50) {
        return { valid: false, message: 'Last name must at least 2 characters' };
    }

    // Define a regular expression for valid first name characters.
    const nameRegex = /^[\p{L} ,.'-]{2,}$/u;

    // Check if the name matches the regular expression
    if (!nameRegex.test(firstName.trim())) {
        return {
            valid: false,
            message: 'Invalid character found on first name',
        };
    }

    if (!nameRegex.test(lastName.trim())) {
        return {
            valid: false,
            message: 'Invalid character found on last name',
        };
    }

    if (middleName || middleName != undefined) {
        if (middleName.trim().length < 2 || middleName.trim().length > 50) {
            return { valid: false, message: 'Last name must at least 2 characters' };
        }

        if (!nameRegex.test(middleName.trim())) {
            return {
                valid: false,
                message: 'Invalid character found on last name',
            };
        }
    }

    // If all checks pass, the name is considered valid
    return {
        valid: true,
        message: 'Name is valid',
    };
};

const calculateAge = (birthDate: Date): number => {
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDifference = today.getMonth() - birthDate.getMonth();
    if (monthDifference < 0 || (monthDifference === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
};

export const PersonHelper = {
    validateName,
    calculateAge,
};
