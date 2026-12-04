import { interface_error_InterfaceError } from '../../../../../../../../../../base/interface-error/index';
import { base_InterfaceErrorCode } from '../../../../../../../../../../../../platform-interface/contract/base';




class ElectronAccountIsolatedSession {
    constructor(session, browserAuthorization){
        this.openBrowserAuthorization = async (request)=>await this.browserAuthorization.open(request);
        this.dispose = async ()=>{
            try {
                await Promise.allSettled([
                    this.session.closeAllConnections(),
                    this.session.clearCache(),
                    this.session.clearStorageData()
                ]);
            } catch (error) {
                throw interface_error_InterfaceError(error, 'The isolated account session could not be disposed.');
            }
        };
        this.session = session;
        this.browserAuthorization = browserAuthorization;
        this.fetch = async (input, init)=>{
            try {
                let sessionInput = input;
                let sessionInit = init;
                if (input instanceof URL) {
                    sessionInput = input.href;
                }
                if (init?.headers) {
                    const headers = new Headers(init.headers);
                    headers.delete('Origin');
                    sessionInit = {
                        ...init,
                        headers
                    };
                }
                return await this.session.fetch(sessionInput, sessionInit);
            } catch (error) {
                throw interface_error_InterfaceError(base_InterfaceErrorCode.NetworkError, 'The isolated account service could not be reached.', {
                    cause: error
                });
            }
        };
    }
}

;

export { ElectronAccountIsolatedSession };
