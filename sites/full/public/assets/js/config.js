/* offscript website — site configuration. The only file to edit at launch.
   ------------------------------------------------------------------------------------------------
   formEndpoint   REQUIRED BEFORE LAUNCH. The URL that receives the contact form.
                  The site sends:  POST <formEndpoint>
                                   Content-Type: application/json
                                   { "intent": "Run my own brokerage" | "Add digital assets to my app",
                                     "email": "name@company.com", "page": "<url>", "sentAt": "<ISO 8601>" }
                  and treats any 2xx answer as success. The endpoint must allow this origin (CORS).
                  While it is empty the form still validates, then hands over to the visitor's email
                  app (mailto: contactEmail) and shows the address, so no enquiry is silently lost.
   contactEmail   Address for the mailto fallback and for send failures. Confirm it before launch.
   requireWorkEmail  true = free mailbox domains are refused with the brand's own line.
*/
window.OFFSCRIPT_CONFIG = {
  formEndpoint: '',
  contactEmail: 'hello@offscript.com',
  requireWorkEmail: true,
  formTimeoutMs: 12000
};

/* Optional engine textures (sky, portal, monolith). Files not listed are never requested. */
window.UB_GEN = ['ub-01.jpg', 'ub-02.jpg', 'ub-03.jpg'];
