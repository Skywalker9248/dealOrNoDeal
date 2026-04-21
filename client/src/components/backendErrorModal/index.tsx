import styled, { keyframes } from "styled-components";
import { useGameContext } from "../../../hooks/useGameContext";

const BackendErrorModal: React.FC = () => {
  const { showBackendErrorModal, retryConnection } = useGameContext();

  if (!showBackendErrorModal) return null;

  return (
    <ModalOverlay>
      <ModalContainer>
        <IconWrapper>⚠️</IconWrapper>
        <Title>Server Unreachable</Title>
        <Message>
          Unable to connect to the game server. This may be due to a cold start
          — please try again in a moment.
        </Message>
        <RetryButton onClick={retryConnection}>Try Again</RetryButton>
      </ModalContainer>
    </ModalOverlay>
  );
};

export default BackendErrorModal;

const fadeIn = keyframes`
  from { opacity: 0; transform: scale(0.95); }
  to   { opacity: 1; transform: scale(1); }
`;

const ModalOverlay = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
`;

const ModalContainer = styled.div`
  background: linear-gradient(180deg, #1a3a5c 0%, #0d2840 50%, #061a2e 100%);
  border: 3px solid #c0392b;
  border-radius: 16px;
  padding: 40px;
  text-align: center;
  box-shadow:
    0 0 40px rgba(192, 57, 43, 0.4),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
  max-width: 420px;
  width: 90%;
  animation: ${fadeIn} 0.2s ease-out;
`;

const IconWrapper = styled.div`
  font-size: 2.5rem;
  margin-bottom: 16px;
`;

const Title = styled.h2`
  color: #ffffff;
  font-size: 1.3rem;
  font-weight: 600;
  letter-spacing: 3px;
  margin: 0 0 16px 0;
  text-transform: uppercase;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
`;

const Message = styled.p`
  color: #a0c4e8;
  font-size: 0.95rem;
  line-height: 1.6;
  margin: 0 0 28px 0;
  letter-spacing: 0.5px;
`;

const RetryButton = styled.button`
  background: linear-gradient(180deg, #2a5a8a 0%, #1a3a5c 100%);
  border: 2px solid #3a7aba;
  border-radius: 8px;
  color: #ffd700;
  font-size: 1rem;
  font-weight: bold;
  padding: 12px 36px;
  cursor: pointer;
  letter-spacing: 2px;
  text-transform: uppercase;
  transition: all 0.2s ease;
  box-shadow:
    0 4px 0 #0d2840,
    0 6px 10px rgba(0, 0, 0, 0.3);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);

  &:hover {
    background: linear-gradient(180deg, #3a7aba 0%, #2a5a8a 100%);
    transform: translateY(-2px);
    box-shadow:
      0 6px 0 #0d2840,
      0 8px 15px rgba(0, 0, 0, 0.3);
    border-color: #5a9ada;
  }

  &:active {
    transform: translateY(2px);
    box-shadow:
      0 2px 0 #0d2840,
      0 3px 5px rgba(0, 0, 0, 0.3);
  }
`;
