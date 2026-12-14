Feature: Finishing and taking back
  Background:
    Given it is "2026-12-14 10:00"
    And the action "Skicka offerten" due "2026-12-14"

  Scenario: A finished action moves to Done
    When I finish "Skicka offerten"
    Then "Skicka offerten" is not in Now
    And "Skicka offerten" is in Done on "2026-12-14"

  Scenario: A mistaken tick can be undone
    When I finish "Skicka offerten"
    And I undo
    Then "Skicka offerten" is shown under "today" in Now

  Scenario: A removed action can be brought back
    When I remove "Skicka offerten"
    And I undo
    Then "Skicka offerten" is shown under "today" in Now
