# 0009: Public navigation and support contact

## Context

Visitors need a clear way to learn what MedQueue Flow does and request non-clinical support without exposing operational contact details in the browser bundle.

## Decision

The shared public layout provides Home, Find Care, Explore, About Us, and Contact Us navigation, plus legal/footer links. Its sticky header, active-navigation treatment, responsive footer, mint feature panels, and elevated form/content surfaces are the shared visual language for public routes. About Us explains the care-coordination purpose and authorization boundaries. Contact Us submits only a name, reply email, subject, and message to the API, warns against sharing health or account information, and shows accessible pending and result feedback.

## Consequences

The browser never receives the support mailbox. Public pages remain lazy route boundaries and keep the shared responsive, accessible portal frame. Contact delivery requires API email configuration.
