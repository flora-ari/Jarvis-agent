import { interface_error_InterfaceError } from '../../../../../../base/interface-error/index';



/** Internal error evidence only; toJSON keeps the existing public error contract. */ const accountConfigurationError = (cause, message, field, rule)=>{
    const error = interface_error_InterfaceError(cause, message);
    try {
        Object.defineProperties(error, {
            startupPhase: {
                value: 'account_configuration'
            },
            startupConfigurationField: {
                value: field
            },
            startupValidationRule: {
                value: rule
            }
        });
    } catch  {
    // An immutable error still carries its original code and cause.
    }
    return error;
};

;

export { accountConfigurationError };
