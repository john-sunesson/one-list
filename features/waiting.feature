Feature: Waiting for somebody else
  Things others have promised should not clutter Now, but must not be lost.

  Background:
    Given it is "2026-12-14 10:00"

  Scenario: Waiting without a date stays out of Now
    Given the action "Få siffror" that waits for "Anna"
    Then "Få siffror" is not in Now
    And "Få siffror" is listed as waiting for "Anna"

  Scenario: On the follow-up date it comes back to Now
    Given the action "Få siffror" that waits for "Anna" due "2026-12-16"
    Then "Få siffror" is not in Now
    When it is "2026-12-16 08:00"
    Then "Få siffror" is shown under "today" in Now
    And "Få siffror" is listed as waiting for "Anna"
