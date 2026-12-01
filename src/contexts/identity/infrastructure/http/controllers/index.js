import { AuthController } from './AuthController.js';
import { UserController } from './UserController.js';
import { JwksController } from './JwksController.js';
import { createAuthMiddleware } from '../middlewares/authMiddleware.js';
import { JwtRsaTokenService } from '../../auth/JwtRsaTokenService.js';
import { GoogleTokenValidatorImpl } from '../../auth/GoogleTokenValidatorImpl.js';
import { BcryptPasswordHasher } from '../../auth/BcryptPasswordHasher.js';
import { CouchbaseUserRepository } from '../../persistence/CouchbaseUserRepository.js';
import { CouchbaseRecoveryCodeRepository } from '../../persistence/CouchbaseRecoveryCodeRepository.js';
import { SystemClock } from '../../../domain/ports/Clock.js';
import { RegisterUser } from '../../../application/use-cases/RegisterUser.js';
import { LoginUser } from '../../../application/use-cases/LoginUser.js';
import { LoginWithGoogle } from '../../../application/use-cases/LoginWithGoogle.js';
import { SetPassword } from '../../../application/use-cases/SetPassword.js';
import { RecoverPassword } from '../../../application/use-cases/RecoverPassword.js';
import { LogoutUser } from '../../../application/use-cases/LogoutUser.js';
import { GetProfile } from '../../../application/use-cases/GetProfile.js';
import { UpdateNickname } from '../../../application/use-cases/UpdateNickname.js';
import { GetJwks } from '../../../application/use-cases/GetJwks.js';

export async function createControllers({ database, env }) {
  // Infrastructure adapters
  const tokenService = new JwtRsaTokenService(env);
  const googleTokenValidator = new GoogleTokenValidatorImpl(env);
  const passwordHasher = new BcryptPasswordHasher(12);
  const userRepository = database ? new CouchbaseUserRepository(database) : null;
  const recoveryCodeRepository = database ? new CouchbaseRecoveryCodeRepository(database) : null;
  const clock = new SystemClock();

  // Use cases
  const useCases = {
    register: new RegisterUser({ userRepository, passwordHasher, tokenService, recoveryCodeRepository }),
    login: new LoginUser({ userRepository, passwordHasher, tokenService }),
    loginGoogle: new LoginWithGoogle({ userRepository, googleTokenValidator, tokenService }),
    setPassword: new SetPassword({ userRepository, passwordHasher, recoveryCodeRepository }),
    recover: new RecoverPassword({ userRepository, recoveryCodeRepository, passwordHasher, clock }),
    logout: new LogoutUser(),
    getProfile: new GetProfile({ userRepository }),
    updateNickname: new UpdateNickname({ userRepository }),
    getJwks: new GetJwks({ tokenService }),
  };

  // Controllers
  const authController = new AuthController({
    register: useCases.register,
    login: useCases.login,
    loginGoogle: useCases.loginGoogle,
    setPassword: useCases.setPassword,
    recover: useCases.recover,
    logout: useCases.logout,
  });
  const userController = new UserController({
    getProfile: useCases.getProfile,
    updateNickname: useCases.updateNickname,
  });
  const jwksController = new JwksController(useCases.getJwks);
  const authMiddleware = createAuthMiddleware(tokenService);

  return { authController, userController, jwksController, authMiddleware };
}
