Feature: Find an action again
  Scenario Outline: Search looks at everything written about an action, finished or not
    Given it is "2026-12-14 10:00"
    And I write down "Skicka offerten" from the meeting "Styrgrupp"
    And "Skicka offerten" has the note "Till Volvo"
    And I finish "Skicka offerten"
    When I search for "<words>"
    Then the search finds "<found>"

    Examples:
      | words           | found           |
      | OFFERT          | Skicka offerten |
      | styrgrupp volvo | Skicka offerten |
      | faktura         |                 |
